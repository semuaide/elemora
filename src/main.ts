import "./ui/styles.css";
import { ElemoraApp } from "./ui/app";

const root = document.getElementById("app");
if (root) {
  new ElemoraApp(root);
}
