import { GAME_ASSETS } from "@/data/gameAssets";

interface GameIconProps {
  id: string;
  size?: number;
  className?: string;
  label?: string;
}

/** Original game sprite. Omit label when adjacent text names the item. */
export function GameIcon({
  id,
  size = 24,
  className = "",
  label = "",
}: GameIconProps) {
  const asset = GAME_ASSETS[id];
  if (!asset) return null;
  const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");

  return (
    <img
      src={`${base}${asset.replace(/^\/+/, "")}`}
      width={size}
      height={size}
      className={`pixel-image game-icon ${className}`}
      alt={label}
      draggable={false}
      decoding="async"
    />
  );
}
