const base =
  "inline-flex min-h-12 items-center justify-center rounded-xl px-5 font-medium transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
  "focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent/85",
  secondary: "border border-border hover:bg-surface",
};

/** Classes for a button or a link that looks like one. */
export const button = (variant: keyof typeof variants = "primary") => `${base} ${variants[variant]}`;
