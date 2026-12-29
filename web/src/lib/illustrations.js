// Static illustrations only. Machine data and endpoint responses are rendered as text.
const symbols = [
  '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>',
  '<rect x="2" y="3" width="8" height="7" rx="1"/><rect x="14" y="14" width="8" height="7" rx="1"/><path d="M6 10v7h8M14 6h4v5"/>',
  '<path d="M1 13h5l2-4 4 11 4-17 3 10h4"/><circle cx="16" cy="3" r="1.5"/>',
  '<path d="M2 18l5-4 4 3 3-6"/><path d="M14 11l3 2 5-9" stroke-dasharray="2 3"/><path d="M14 4v17" opacity=".5"/>',
  '<path d="M3 12h18M4 6v12m8-12v12m8-12v12"/><circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="20" cy="12" r="2"/>',
  '<path d="M3 4h18v13H8l-5 4zM7 9h10M7 13h6"/>',
  '<circle cx="12" cy="4" r="3"/><circle cx="4" cy="19" r="3"/><circle cx="20" cy="19" r="3"/><path d="M11 7L5 16m8-9 6 9M7 19h10"/>',
];
export const icon = (i) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" class="ico" aria-hidden="true">' +
  symbols[i] +
  "</svg>";
export const githubIcon =
  '<svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M4 2h12v16H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm-2 14a2 2 0 0 1 2-2h12M6 2v6l2-2 2 2V2"/></svg>';
export function diagramIcon(kind) {
  const wave =
    "M5 35L14 27 21 36 33 17 40 31 49 25 58 40 66 19 73 32 84 15 90 27 103 21";
  const curve =
    '<path d="M4 33L12 26 20 31 29 14 37 32 46 22 53 27"/><path d="M53 27L62 17 70 21 79 11 88 24 103 15" stroke-dasharray="4 4"/><path d="M54 7V47" opacity=".3"/>';
  const grid =
    '<rect x="15" y="6" width="78" height="43" rx="4"/><path d="M16 17H92M16 28H92M16 38H92M41 7V48M66 7V48"/>';
  const lines = '<path d="M18 12H52M18 20H40M18 28H52M18 36H38"/>';
  const link =
    '<path d="M17 14L53 28 16 42M53 28L90 11M53 28L89 42"/><g fill="var(--tint)"><rect x="6" y="7" width="23" height="13" rx="3"/><rect x="6" y="35" width="23" height="13" rx="3"/><rect x="79" y="4" width="23" height="13" rx="3"/><rect x="79" y="35" width="23" height="13" rx="3"/><circle cx="53" cy="28" r="9"/></g>';
  const pic = {
    table:
      '<rect x="15" y="28" width="78" height="10" fill="var(--edge)" stroke="none"/>' +
      grid,
    examples:
      '<path d="M9 9H57V45H9Z M9 21H57 M9 33H57 M23 9V45 M40 9V45"/><path d="M63 27H79M74 22L79 27 74 32"/><rect x="85" y="18" width="17" height="18" rx="3" fill="var(--tint)"/><path d="M90 26L93 29 98 23"/>',
    risk: '<rect x="13" y="7" width="82" height="41" rx="5"/><path d="M22 18H62M22 28H50M22 38H39" opacity=".45"/><path d="M72 22Q72 16 79 16Q88 16 85 23L79 29V31M79 38V39" stroke-width="2.8"/>',
    links: link,
    network: link + '<circle cx="53" cy="28" r="15" stroke-dasharray="3 4"/>',
    wave: '<path d="' + wave + '"/><path d="M5 46H103" opacity=".32"/>',
    mask:
      '<path d="' +
      wave +
      '"/><rect x="34" y="6" width="32" height="40" fill="var(--tint)" stroke-dasharray="3 4"/><path d="M34 17L40 28 49 22 57 37 66 19" stroke-dasharray="3 4"/>',
    flag:
      '<path d="' +
      wave +
      '"/><circle cx="33" cy="17" r="7" fill="var(--tint)"/><circle cx="84" cy="15" r="7" fill="var(--tint)"/>',
    curve: curve,
    future:
      '<path d="M6 43H101M7 13V43" opacity=".35"/><path d="M10 32L20 24 31 36 42 13 54 28 65 16 78 25 92 9M80 10L92 9 90 21"/>',
    sequence:
      '<path d="M5 28H101M12 21V35M97 21V35"/><g fill="var(--tint)"><rect x="25" y="21" width="14" height="14" rx="2"/><rect x="52" y="21" width="14" height="14" rx="2"/><circle cx="82" cy="28" r="7"/></g>',
    encoder:
      '<rect x="13" y="7" width="15" height="40" rx="3"/><rect x="41" y="14" width="14" height="27" rx="3"/><rect x="69" y="21" width="15" height="13" rx="3"/><path d="M28 27H41M55 27H69M84 27H100M95 22L100 27 95 32"/>',
    vector:
      '<rect x="4" y="14" width="100" height="27" rx="5"/><path d="M15 25V31M29 22V35M42 25V31M56 20V36M69 23V34M82 25V31M95 20V36" stroke-width="4"/>',
    words:
      lines +
      '<rect x="59" y="12" width="41" height="30" rx="4"/><path d="M59 22H100M59 32H100M79 12V42"/>',
    language:
      '<path d="M18 4H89Q95 4 95 10V33Q95 39 89 39H45L32 50V39H18Q12 39 12 33V10Q12 4 18 4Z"/><path d="M25 16H82M25 26H48M56 26H71"/>',
    batch:
      '<path d="M9 16L54 4 99 16 54 28Z" fill="var(--tint)"/><path d="M9 26L54 38 99 26M9 36L54 48 99 36"/>',
  };
  return (
    '<svg viewBox="0 0 108 54" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    pic[kind] +
    "</svg>"
  );
}
