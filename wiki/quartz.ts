import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import { visit } from "unist-util-visit"
import type { Root, Element, RootContent } from "hast"
import type { Root as MarkdownRoot } from "mdast"

const config = await loadQuartzConfig()

// A generated collection already supplies its directory. Render it as an
// article instead of appending Quartz's second folder/date listing.
const articlePage = config.plugins.pageTypes?.find((page) => page.name === "ContentPage")
if (articlePage) config.plugins.pageTypes!.push({
  ...articlePage, name: "CampaignCollection", priority: 100, layout: "campaign-collection",
  match: ({ fileData }: any) => ["knowledge", "directory", "reference"].includes(fileData.frontmatter?.collection),
})

// Quartz normally treats root-relative Markdown links as wiki links. Restore
// links into the existing campaign site after the wiki's own link processing.
config.plugins.transformers.push({
  name: "CampaignSiteLinks",
  markdownPlugins() {
    return [() => (tree: MarkdownRoot) => {
      visit(tree, "link", (node) => {
        // Keep structured map fragments out of Quartz's heading slugifier.
        if (node.url.startsWith("/campaign-gazetteer/")) node.url = `https://campaign-site.invalid${node.url}`
      })
    }]
  },
  htmlPlugins() {
    return [() => (tree: Root, file: any) => {
      const collection = file.data.frontmatter?.collection
      if (collection === "directory" || collection === "reference") {
        const list = tree.children.find((child): child is Element => child.type === "element" && child.tagName === "ul")
        if (list) list.properties.className = [collection === "reference" ? "subject-index" : "subject-entries"]
      }
      if (file.data.frontmatter?.collection === "knowledge") {
        // Preserve ordinary Markdown authoring while making the published index
        // a compact, keyboard-accessible list. The full text stays in the HTML.
        const children: RootContent[] = []
        for (let i = 0; i < tree.children.length; i++) {
          const heading = tree.children[i]
          if (heading.type !== "element" || heading.tagName !== "h3") { children.push(heading); continue }
          const body: RootContent[] = []
          while (i + 1 < tree.children.length) {
            const next = tree.children[i + 1]
            if (next.type === "element" && /^h[123]$/.test(next.tagName)) break
            body.push(next); i++
          }
          const previewAt = body.findIndex((node) => node.type === "element" && node.tagName === "p")
          const preview = previewAt >= 0 ? body.splice(previewAt, 1)[0] as Element : undefined
          const title = heading.children.filter((node) => node.type !== "element" || node.tagName !== "a")
          children.push({ type: "element", tagName: "details", properties: { className: ["knowledge-entry"], id: heading.properties.id }, children: [
            { type: "element", tagName: "summary", properties: {}, children: [
              { type: "element", tagName: "span", properties: { className: ["entry-title"] }, children: title },
              { type: "element", tagName: "span", properties: { className: ["entry-preview"] }, children: preview?.children ?? [] },
            ] },
            { type: "element", tagName: "div", properties: { className: ["entry-body"] }, children: body },
          ] } as Element)
        }
        tree.children = children
      }
      // History remains accessible without dominating active requests on phones.
      const textOf = (node: any): string => node.type === "text" ? node.value : (node.children ?? []).map(textOf).join("")
      for (let i = 0; i < tree.children.length; i++) {
        const heading = tree.children[i]
        if (heading.type !== "element" || heading.tagName !== "h2" || !/^(Resolved|Past requests)$/.test(textOf(heading).trim())) continue
        const body: RootContent[] = []
        while (i + 1 < tree.children.length) {
          const next = tree.children[i + 1]
          if (next.type === "element" && /^h[12]$/.test(next.tagName)) break
          body.push(...tree.children.splice(i + 1, 1))
        }
        tree.children[i] = { type: "element", tagName: "details", properties: { className: ["request-history"], id: heading.properties.id }, children: [
          { type: "element", tagName: "summary", properties: {}, children: [{ type: "text", value: textOf(heading) }] },
          ...body,
        ] }
      }
      const sections = tree.children.filter((node): node is Element => node.type === "element" && (node.tagName === "h2" || (node.tagName === "details" && (node.properties.className as string[] | undefined)?.includes("request-history"))) && typeof node.properties.id === "string")
        if (sections.length > 1) tree.children.unshift({ type: "element", tagName: "nav", properties: { className: ["article-jumps"], ariaLabel: "On this page" }, children: sections.map((heading) => ({
        type: "element", tagName: "a", properties: { href: `#${heading.properties.id}` },
        children: heading.tagName === "details" ? [{ type: "text", value: textOf(heading.children[0]) }] : heading.children.filter((node) => node.type !== "element" || node.tagName !== "a"),
        })) })
        tree.children.unshift({ type:"element", tagName:"nav", properties:{className:["campaign-links"],ariaLabel:"Campaign"}, children:
          [["Home",""],["Party Knowledge","journal/"],["Map","map/"],["Calendar","calendar/"],["The Five Realms","realms/"],["Encyclopedia","wiki/"]].map(([label,route])=>({
            type:"element" as const,tagName:"a",properties:{href:"/campaign-gazetteer/"+route},children:[{type:"text" as const,value:label}]
          }))
        })
        visit(tree, "element", (node) => {
        if (file.data.frontmatter?.kind === "settlement" && node.tagName === "table") {
          node.properties.className = ["settlement-directory"]
          const head = node.children.find((child): child is Element => child.type === "element" && child.tagName === "thead")
          const row = head?.children.find((child): child is Element => child.type === "element" && child.tagName === "tr")
          const headers = row?.children.filter((child): child is Element => child.type === "element" && child.tagName === "th") ?? []
          const textOf = (element: any): string => element.type === "text" ? element.value : (element.children ?? []).map(textOf).join("")
          visit(node, "element", (cell, index, parent) => {
            if (cell.tagName === "td" && parent && typeof index === "number") {
              const column = parent.children.slice(0, index).filter((sibling) => sibling.type === "element" && sibling.tagName === "td").length
              cell.properties.dataLabel = headers[column] ? textOf(headers[column]) : ""
            }
          })
        }
        if (node.tagName !== "a" || typeof node.properties.href !== "string") return
        const destination = node.properties.href.replace(/^https:\/\/campaign-site\.invalid/, "")
        const match = destination.match(/^(?:\.{1,2}\/)*\/?campaign-gazetteer\/(.*)$/)
        if (!match) return
        node.properties.href = `/campaign-gazetteer/${match[1]}`
        node.properties["data-router-ignore"] = true
        node.properties["data-no-popover"] = "true"
        node.properties.className = ["external", "campaign-site-link"]
        delete node.properties["data-slug"]
      })
      if (Array.isArray(file.data.links)) file.data.links = file.data.links.filter((link: string) => !link.startsWith("campaign-gazetteer/"))
    }]
  },
})

export default config
export const layout = await loadQuartzLayout()
