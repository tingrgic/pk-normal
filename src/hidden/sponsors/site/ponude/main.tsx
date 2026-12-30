import React from "react";
import { createRoot } from "react-dom/client";
import "../../../../styles/fonts.css";
import "../../../../styles/main.css";
import "../../../../lib/feel/feel.css";
import "../../sponsors.css";
import List from "../../List";

createRoot(document.getElementById("root")!).render(<React.StrictMode><List /></React.StrictMode>);
