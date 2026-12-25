import { nations } from "../../content/site";
import { SiteHeader } from "../components/site-header";
import { Moodboard } from "../components/moodboard";
import styles from "../overview.module.css";

export const metadata = { title: "The Five Realms · Campaign Gazetteer" };
const base=process.env.NEXT_PUBLIC_SITE_PREFIX??"";
const indexNames = {
  xiiom: "Xiiom", kumoi: "Kumoi", namarath: "Great Namarath",
  endulia: "Endulia", "serevan-empire": "The Serevan Remnant",
};

export default function Realms(){
  return <div className={styles.paper} id="top">
    <SiteHeader current="/realms/"/>
    <main id="main-content" className={styles.sheet+" "+styles.atlas} tabIndex={-1}>
      <div className={styles.title}><h1>The Five Realms</h1></div>
      <nav className={styles.index} aria-label="Realms on this page">
        {nations.map(n=><a key={n.id} href={"#"+n.id}>{indexNames[n.id as keyof typeof indexNames] ?? n.name}</a>)}
      </nav>
      {nations.map((n,i)=><article className={styles.realms} id={n.id} key={n.id}>
        <h2><span aria-hidden="true">{["I","II","III","IV","V"][i]}.</span>
          <span>{n.name}</span>{n.nativeName&&<span lang="ja">{n.nativeName}</span>}</h2>
        <div className={styles.columns}>
          <div><p>{n.description}</p><p className={styles.capital}><b>Capital.</b> {n.capital}</p></div>
          <div><h3>{n.id==="xiiom"?<a href={base+"/campaign-primer/#the-chasm-of-man"}>{n.siteName}</a>:n.siteName}</h3>
          <p>{n.siteDescription}</p></div>
        </div>
        <Moodboard name={n.name} href={n.pinterestBoard}/>
        <a href="#top">Back to index ↑</a>
      </article>)}
    </main>
  </div>
}
