import { Avatar } from "@/components/Avatar/Avatar";
import { GravityText } from "@/components/GravityText/GravityText";
import { EMAIL } from "@/lib/site";
import styles from "./Intro.module.css";

// The introduction at the top of the home page: the avatar, one line about
// who this is, the big greeting, and the Contact button.
//
// GravityText wraps words so that SpaceSimulation can lean each one toward
// the black hole. The button's label is marked the same way by hand.
export function Intro() {
  return (
    <div className={styles.intro}>
      <Avatar />
      <p className={styles.eyebrow}><GravityText>Full Stack Software Engineer</GravityText></p>
      <h1 className={`title-screen ${styles.headline}`}><GravityText>{"Hello, I'm Luke."}</GravityText></h1>
      <div className={styles.buttonRow}>
        <a href={`mailto:${EMAIL}`} className="pixel-button-primary">
          <span data-hole-text>Contact me <span aria-hidden="true">✦</span></span>
        </a>
      </div>
    </div>
  );
}
