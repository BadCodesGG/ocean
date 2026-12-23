/**
 * A page can frame this site for children with `<iframe name="kids">`. In that frame, links to other sites do nothing,
 * so a child can't wander off. Anywhere else this does nothing.
 */
const SCRIPT = `if(self!==top&&name==="kids")addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(a&&!a.download&&a.origin!==location.origin){e.preventDefault();e.stopPropagation()}},true)`;

export function KidsFrame() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
