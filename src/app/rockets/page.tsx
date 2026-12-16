import { RocketIdle } from "@/components/rockets/RocketIdle";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Rocket Lab Works — Command Center",
};

export default function RocketsPage() {
  return (
    <div className="h-[calc(100vh-3rem)]">
      <RocketIdle />
    </div>
  );
}
