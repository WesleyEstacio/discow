export function toFileNameSlug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
}

export function isTouchDeviceWithShareSheet(shareData: ShareData): boolean {
  return (
    typeof navigator.canShare === "function" &&
    navigator.canShare(shareData) &&
    window.matchMedia("(pointer: coarse)").matches
  )
}

export function downloadFile(file: File) {
  const objectUrl = URL.createObjectURL(file)
  const downloadLink = document.createElement("a")
  downloadLink.href = objectUrl
  downloadLink.download = file.name
  downloadLink.click()
  URL.revokeObjectURL(objectUrl)
}

export function isShareCancelledByUser(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}
