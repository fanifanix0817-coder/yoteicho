/* 型の確認（npm run check）だけに使う宣言。アプリの動きには関係しない。
   イベントの target は実際には要素なので、要素のよくある操作を使えるものとして扱う */
interface EventTarget {
  closest(s: string): any;
  matches(s: string): boolean;
  readonly dataset: DOMStringMap;
  value: string;
  checked: boolean;
  id: string;
  click(): void;
  files?: FileList | null;
}
interface Window {
  __YT: any;
}
