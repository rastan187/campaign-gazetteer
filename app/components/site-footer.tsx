import Link from "next/link";
import { navigation } from "../../content/navigation";
export function SiteFooter() {
  return <footer className="campaign-footer"><span>Campaign Gazetteer</span>
    <nav aria-label="Footer navigation">{navigation.map((item) => { const NavLink = "standalone" in item ? "a" : Link; return <NavLink key={item.href} href={"standalone" in item ? `${process.env.GITHUB_PAGES === "true" ? "/campaign-gazetteer" : ""}${item.href}` : item.href} target={"external" in item ? "_blank" : undefined} rel={"external" in item ? "noreferrer" : undefined}>{item.label}{"external" in item ? " ↗" : ""}</NavLink>; })}</nav></footer>;
}
