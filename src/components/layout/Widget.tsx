import { ReactNode } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type WidgetVariant = "standard" | "dense" | "featured" | "interactive";

const variantClasses: Record<WidgetVariant, string> = {
  standard: "",
  dense: "data-[slot=card]:[--card-spacing:--spacing(3)]",
  featured: "aether-edge",
  interactive: "transition-colors hover:border-ring/40",
};

export function Widget({
  title,
  action,
  children,
  className,
  contentClassName,
  variant = "standard",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Panel treatment: dense (12px padding), featured (cyan top edge), interactive (hover affordance). */
  variant?: WidgetVariant;
}) {
  return (
    <Card
      className={cn(
        "relative flex flex-col",
        variantClasses[variant],
        className
      )}
    >
      {title && (
        <CardHeader className="items-center space-y-0 pb-2">
          <CardTitle className="text-sm font-medium tracking-tight text-muted-foreground">
            {title}
          </CardTitle>
          {action && <CardAction>{action}</CardAction>}
        </CardHeader>
      )}
      <CardContent className={cn("flex-1", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}
