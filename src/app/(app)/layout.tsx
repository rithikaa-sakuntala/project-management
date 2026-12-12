import { Nav } from "@/components/Nav";
import { requireStaff } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <>
      <Nav user={user} />
      <div className="container">{children}</div>
    </>
  );
}
