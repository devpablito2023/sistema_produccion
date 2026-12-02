import { RegisterServiceWorker } from "@/components/register-sw";
import { CampoClient } from "./campo-client";

type Props = { params: Promise<{ token: string }> };

export default async function CampoTrabajoPage({ params }: Props) {
  const { token } = await params;
  return (
    <>
      <RegisterServiceWorker />
      <CampoClient token={token} />
    </>
  );
}
