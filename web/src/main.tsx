import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Board } from "./Board.js";
import "./board.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <Board />
  </StrictMode>,
);
