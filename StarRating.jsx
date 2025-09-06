// src/StarRating.jsx
import React, { useEffect, useState } from "react";
import "./Dashboard.css";

/**
 * Reusable star rating component.
 *
 * Props:
 * - rating: number (can be fractional, displays numeric label)
 * - max: number (default 5)
 * - editable: boolean (default true)
 * - onChange: function(newRating)
 * - size: px (default 18)
 */
export default function StarRating({
  rating = 0,
  max = 5,
  editable = true,
  onChange,
  size = 18,
}) {
  const [hover, setHover] = useState(0);
  const [display, setDisplay] = useState(Math.round(rating));

  useEffect(() => {
    setDisplay(Math.round(rating));
  }, [rating]);

  function handleKey(e, i) {
    if (!editable) return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(max, display + 1);
      onChange && onChange(next);
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      const prev = Math.max(1, display - 1);
      onChange && onChange(prev);
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChange && onChange(i);
    }
  }

  return (
    <div
      className="star-rating"
      role={editable ? "radiogroup" : undefined}
      aria-label={editable ? `Rate from 1 to ${max}` : `Rating ${rating}`}
      style={{ display: "inline-flex", gap: 6, alignItems: "center" }}
    >
      {Array.from({ length: max }, (_, idx) => {
        const i = idx + 1;
        const filled = hover ? i <= hover : i <= display;
        return (
          <button
            key={i}
            type="button"
            className={`star ${filled ? "filled" : "empty"}`}
            onMouseEnter={() => editable && setHover(i)}
            onMouseLeave={() => editable && setHover(0)}
            onFocus={() => editable && setHover(i)}
            onBlur={() => editable && setHover(0)}
            onClick={() => editable && onChange && onChange(i)}
            onKeyDown={(e) => handleKey(e, i)}
            aria-checked={display === i}
            role={editable ? "radio" : undefined}
            title={editable ? `Rate ${i} star${i > 1 ? "s" : ""}` : `${i} star`}
            style={{
              background: "transparent",
              border: 0,
              padding: 6,
              cursor: editable ? "pointer" : "default",
            }}
          >
            <svg
              className="star-icon"
              viewBox="0 0 24 24"
              width={size}
              height={size}
              focusable="false"
              aria-hidden="true"
            >
              <path
                d="M12 .587l3.668 7.431 8.2 1.192-5.934 5.788 1.402 8.17L12 18.896l-7.336 3.872 1.402-8.17L.132 9.21l8.2-1.192z"
                fill={filled ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1"
              />
            </svg>
          </button>
        );
      })}
      <span style={{ marginLeft: 6, fontSize: 13, color: "#374151" }}>
        {Number.isFinite(rating) ? rating.toFixed(1) : "—"}
      </span>
    </div>
  );
}
