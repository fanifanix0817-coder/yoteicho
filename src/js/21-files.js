/* ファイルの保存（ブラウザのダウンロード） */
async function saveFile(name, data, mime) {
  try {
    const u = URL.createObjectURL(new Blob([data], { type: mime }));
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
    return "ok";
  } catch (e) {
    return "fail";
  }
}
const stampD = () => today().replace(/-/g, "");

