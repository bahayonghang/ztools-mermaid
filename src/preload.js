const { contextBridge } = require('electron');
const { clipboard, nativeImage } = require('electron');
const fs = require('fs/promises');

async function writeBuffer(filePath, input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  await fs.writeFile(filePath, buffer);
}

contextBridge.exposeInMainWorld('mermaidBridge', {
  readClipboardText: async () => clipboard.readText(),
  readTextFile: async (filePath) => fs.readFile(filePath, 'utf8'),
  writeTextFile: async (filePath, content) => fs.writeFile(filePath, content, 'utf8'),
  writeBinaryFile: async (filePath, bytes) => writeBuffer(filePath, bytes),
  writeClipboardPng: async (dataUrl) => {
    const image = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(image);
  },
});
