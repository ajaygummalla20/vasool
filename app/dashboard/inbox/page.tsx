import Messages from "@/components/Messages";
export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ invoice?: string; contract?: string }>;
}) {
  const { invoice, contract } = await searchParams;
  return (
    <Messages
      key={invoice || contract || "all"}
      invoice={invoice}
      contract={contract}
    />
  );
}
