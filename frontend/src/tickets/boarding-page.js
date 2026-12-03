// CRF-000069: pantalla de validación del QR al abordar (cámara + código escrito).
import { createApiClient } from "../api/api-client.js";
import { MESSAGES, createBoardingController } from "./boarding-core.js";

const SCAN_INTERVAL_MS = 300;
const $ = (selector) => document.querySelector(selector);
const status = $("#boarding-status");
const content = $("#boarding-content");
const login = $("#boarding-login");
const form = $("#boarding-form");
const input = $("#boarding-code");
const submit = $("#boarding-submit");
const cameraButton = $("#boarding-camera");
const cameraStop = $("#boarding-camera-stop");
const cameraBox = $("#boarding-camera-box");
const video = $("#boarding-video");
const cameraNote = $("#boarding-camera-note");
const result = $("#boarding-result");
const resultTitle = $("#boarding-result-title");
const resultLines = $("#boarding-result-lines");
const main = document.querySelector("main");

let stream = null;
let scanTimer = null;

const controller = createBoardingController({
  client: createApiClient(),
  view: {
    render({ mode, message }) {
      status.textContent = message;
      content.hidden = mode !== "ready";
      login.hidden = !["signed-out", "forbidden", "error"].includes(mode);
      main.setAttribute("aria-busy", String(mode === "checking"));
      if (mode !== "checking") status.focus();
    },
    setBusy(busy) {
      submit.disabled = busy;
      submit.textContent = busy ? "Validando…" : "Validar";
    },
    result({ tone, title, lines }) {
      result.hidden = false;
      result.dataset.tone = tone;
      resultTitle.textContent = title;
      resultLines.replaceChildren(
        ...lines.map((line) => {
          const item = document.createElement("li");
          item.textContent = line;
          return item;
        }),
      );
      input.value = "";
      input.focus();
    },
  },
});

function stopCamera() {
  clearInterval(scanTimer);
  scanTimer = null;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  cameraBox.hidden = true;
  cameraButton.hidden = false;
}

async function startCamera() {
  try {
    const detector = new globalThis.BarcodeDetector({ formats: ["qr_code"] });
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    cameraBox.hidden = false;
    cameraButton.hidden = true;
    scanTimer = setInterval(async () => {
      const [code] = await detector.detect(video).catch(() => []);
      if (!code?.rawValue) return;
      stopCamera();
      controller.validate(code.rawValue);
    }, SCAN_INTERVAL_MS);
  } catch {
    stopCamera();
    cameraNote.textContent = MESSAGES.cameraDenied;
    cameraNote.hidden = false;
  }
}

const cameraAvailable =
  typeof globalThis.BarcodeDetector === "function" &&
  typeof navigator.mediaDevices?.getUserMedia === "function";
if (cameraAvailable) cameraButton.hidden = false;
else {
  cameraNote.textContent = MESSAGES.noCamera;
  cameraNote.hidden = false;
}

cameraButton.addEventListener("click", startCamera);
cameraStop.addEventListener("click", stopCamera);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  controller.validate(input.value);
});
window.addEventListener("pagehide", stopCamera);

controller.start();
