interface Props {
  title: string;
  description: string;
}

// Used for nav entries that belong to later phases (Weekly Planner,
// Marketing Hub, AI Business Advisor, Reports). Keeps navigation complete
// while being honest that the functionality isn't built yet.
export default function ComingSoon({ title, description }: Props) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
      <h1 className="text-2xl font-semibold text-slate-800">{title}</h1>
      <p className="mt-2 text-sm uppercase tracking-wide text-cyan-600">Coming soon</p>
      <p className="mt-4 text-slate-600">{description}</p>
    </div>
  );
}
