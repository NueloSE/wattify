const base =
  "inline-flex items-center justify-center font-semibold transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
  "focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent/85",
  secondary: "border border-border bg-surface hover:bg-accent-soft",
};

const sizes = {
  md: "min-h-12 rounded-full px-5",
  lg: "min-h-14 rounded-full px-6 text-lg",
};

/** Classes for a button or a link that looks like one. */
export const button = (variant: keyof typeof variants = "primary", size: keyof typeof sizes = "md") =>
  `${base} ${variants[variant]} ${sizes[size]}`;

export const card = "rounded-3xl border border-border bg-surface p-5 shadow-[inset_0_1px_0_oklch(1_0_0/0.07)]";

export const input =
  "min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
