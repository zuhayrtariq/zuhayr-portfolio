/** A hundred deadlines, ten to a row, with the missed ones filled in. */
const Hundred = ({ name, says, missed }: { name: string; says: string; missed: number }) => (
  <figure className="min-w-0 flex-1">
    <svg aria-hidden="true" viewBox="0 0 119 119" className="block w-full">
      {Array.from({ length: 100 }, (_, index) => {
        const part = Math.min(1, Math.max(0, missed - index));
        const [x, y] = [(index % 10) * 12, Math.floor(index / 10) * 12];
        return (
          <g key={index}>
            <rect x={x} y={y} width="11" height="11" className="fill-second casual:fill-pale" />
            {part > 0 && <rect x={x} y={y + 11 * (1 - part)} width="11" height={11 * part} className="fill-strong" />}
          </g>
        );
      })}
    </svg>
    <figcaption className="mt-3">
      <span className="block font-semibold">{name}</span>
      {says}
    </figcaption>
  </figure>
);

/** What the contract dashboard changed, drawn as two times a hundred squares. The numbers are the ones on its page. */
const Missed = () => (
  <div className="flex max-w-[34rem] gap-6 sm:gap-9">
    <Hundred name="Before the dashboard" says="About 20 in 100 deadlines missed" missed={20} />
    <Hundred name="With it" says="Nearly none missed" missed={0.4} />
  </div>
);

export default Missed;
