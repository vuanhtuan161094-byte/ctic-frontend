// No envelope or delivery. Only use the title and plain text already visible to the customer.
export function downloadDraft(label: string, title: string, message: string) {
  const encode = (text: string) => {
    const bytes = new TextEncoder().encode(text);
    let raw = "";
    for (const byte of bytes) raw += String.fromCharCode(byte);
    return btoa(raw);
  };
  const subject = (label + " · " + title).replace(/[\r\n]/g, " ").match(/.{1,10}/gu)
    ?.map(part => "=?UTF-8?B?" + encode(part) + "?=").join("\r\n ");
  const content = encode([label, title, message].join("\r\n\r\n")).match(/.{1,76}/g)?.join("\r\n");
  const email = ["X-Unsent: 1", "Subject: " + subject, "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", content, ""].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([email], { type: "message/rfc822" }));
  a.download = "CTIC-draft.eml";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
