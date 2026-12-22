import { UserDetail } from "@/rebuild/Workspace";
import { Intercepted } from "@/rebuild/Shell";
export default function Page() {
  return (
    <Intercepted title="UserDetail">
      <UserDetail />
    </Intercepted>
  );
}
