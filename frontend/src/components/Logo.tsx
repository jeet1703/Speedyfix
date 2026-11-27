import { Link } from 'react-router-dom';

/** The round badge beside the shop's name. The image is 126px square, so it stays sharp up to about 60px on screen. */
const BADGE = `${import.meta.env.BASE_URL}img/logo-badge.png`;

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link to="/" className={'logo' + (inverted ? ' logo--inverted' : '')} aria-label="SpeedyFix Auto Sales, home">
      <img className="logo__badge" src={BADGE} alt="" width={126} height={126} />
      <span className="logo__text">
        <span className="logo__mark">SPEEDY<span>FIX</span></span>
        <span className="logo__sub">Auto Sales</span>
      </span>
    </Link>
  );
}
