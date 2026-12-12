export function questionText(text: string): string;
export function questionText(text: string | undefined): string | undefined;
export function questionText(text: string | undefined) {
 return text?.replace(/\\r\\n|\\n/g, '\n');
}
