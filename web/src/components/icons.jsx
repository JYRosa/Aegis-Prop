const baseProps = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function VerifiedIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 3l7 3v5c0 4.2-2.8 7.6-7 9-4.2-1.4-7-4.8-7-9V6l7-3z" />
      <path d="M9 11.5l2 2 4-4.5" />
    </svg>
  );
}

export function SecureIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <path d="M12 14v2.5" />
    </svg>
  );
}

export function MatchIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M4 7h9" />
      <path d="M10 4l3 3-3 3" />
      <path d="M20 17h-9" />
      <path d="M14 14l-3 3 3 3" />
    </svg>
  );
}

export function ScaleIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 4v16" />
      <path d="M8 20h8" />
      <path d="M4 7h16" />
      <path d="M4 7l-2.2 5h4.4z" />
      <path d="M20 7l-2.2 5h4.4z" />
    </svg>
  );
}

export function CommunityIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="9" cy="7" r="3.2" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.2a3.2 3.2 0 0 1 0 6" />
      <path d="M17 13.4a6.5 6.5 0 0 1 4.5 6.2" />
    </svg>
  );
}
