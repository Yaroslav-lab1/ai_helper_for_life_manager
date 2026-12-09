export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <button className="axel-logo" onClick={onClick} aria-label="Axel One — главная">
      <span>A</span>
      <span>X</span>
      <span className="gold-letter">E</span>
      <span>L</span>
      <i />
      <span>O</span>
      <span>N</span>
      <span>E</span>
    </button>
  )
}
