/** Three chips in a stack: a full stack, with one bite taken. */
export default function Logo({ size = 40 }: { size?: number }) {
  return <img src="/logo.svg" alt="" width={size} height={size} />;
}
