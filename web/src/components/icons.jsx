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

export function HomeIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6 9.5V19a1 1 0 0 0 1 1h3.5v-5h3V20H17a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export function UserIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function LogoutIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" />
      <path d="M14 12H22" />
      <path d="M19 9l3 3-3 3" />
    </svg>
  );
}

export function LoginIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5" />
      <path d="M14 12H4" />
      <path d="M7 9 4 12l3 3" />
    </svg>
  );
}

export function MyPageIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
      <path d="M17 4.5h3v3" />
      <path d="M20 4.5l-4.5 4.5" />
    </svg>
  );
}

export function UploadIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 16V4" />
      <path d="M8 8l4-4 4 4" />
      <path d="M20 16v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2" />
    </svg>
  );
}

export function FileSearchIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <circle cx="11.5" cy="14.5" r="2.5" />
      <path d="M13.3 16.3 15 18" />
    </svg>
  );
}

export function CommunityIcon(props) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M5 4.5h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-5.2L8.5 19.5V15.5H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" />
      <path d="M8.5 9h7" />
      <path d="M8.5 12h4.5" />
    </svg>
  );
}
