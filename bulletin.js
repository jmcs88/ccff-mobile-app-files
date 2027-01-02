const PDFJS_BASE_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build";
const bulletin = document.getElementById("bulletin-content");

function showBulletinError(error) {
  console.error("Could not render the church bulletin:", error);

  const viewer = document.createElement("object");
  viewer.className = "bulletin-native";
  viewer.data = "pdf.pdf#toolbar=0&navpanes=0";
  viewer.type = "application/pdf";
  viewer.setAttribute("aria-label", "Church bulletin PDF");

  const iframe = document.createElement("iframe");
  iframe.src = "pdf.pdf#toolbar=0&navpanes=0";
  iframe.title = "Church bulletin";

  const message = document.createElement("p");
  message.className = "bulletin-status";

  const link = document.createElement("a");
  link.href = "pdf.pdf";
  link.textContent = "Open the latest church bulletin";

  message.append(link);
  iframe.append(message);
  viewer.append(iframe);
  bulletin.replaceChildren(viewer);
}

async function renderBulletin() {
  const pdfjs = await import(`${PDFJS_BASE_URL}/pdf.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE_URL}/pdf.worker.mjs`;

  const pdf = await pdfjs.getDocument("pdf.pdf").promise;
  const pages = document.createDocumentFragment();
  const outputScale = Math.min(window.devicePixelRatio || 1, 2);

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(bulletin.clientWidth / baseViewport.width, 1.4);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("A 2D canvas context is unavailable.");
    }

    canvas.className = "bulletin-page";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Church bulletin page ${pageNumber}`);
    canvas.width = Math.floor(viewport.width * outputScale);
    canvas.height = Math.floor(viewport.height * outputScale);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    await page.render({
      canvasContext: context,
      viewport,
      transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0]
    }).promise;

    pages.append(canvas);
  }

  bulletin.replaceChildren(pages);
}

renderBulletin().catch(showBulletinError);
