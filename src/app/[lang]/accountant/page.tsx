import { redirect } from "next/navigation";

export default async function AccountantRedirect({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  redirect(`/${lang}/dashboard/finance`);
}
