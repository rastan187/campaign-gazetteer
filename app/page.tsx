
import { site } from "../content/site";
import { SiteHeader } from "./components/site-header";
import { Overview } from "./overview";
import styles from "./overview.module.css";

const prefix=process.env.NEXT_PUBLIC_SITE_PREFIX??"";

export default function Home() {
  return <div className={styles.paper} id="top">
    <SiteHeader current="/" />
    <main className={styles.sheet} id="main-content" tabIndex={-1}>
      <div className={styles.title}>
        <h1>{site.title}</h1>
      </div>
      <Overview/>

      <footer><a href={prefix+"/campaign-primer/"}>Campaign primer</a><a href={prefix+"/house-rules/"}>House rules</a><a href="#top">Back to top</a></footer>
    </main>
  </div>;
}
