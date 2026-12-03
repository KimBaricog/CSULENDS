// Shows a drawn avatar, or the first letter of the name when there is none.
export default function Avatar({ url, name = "", size = 40, className = "" }) {
  const initial = name.trim()[0]?.toUpperCase() || "?";
  const style = { width: size, height: size, fontSize: size * 0.42 };
  return url ? (
    <img
      className={`avatar-img ${className}`}
      src={url}
      alt=""
      style={style}
      loading="lazy"
    />
  ) : (
    <span
      className={`avatar-initial ${className}`}
      style={style}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
