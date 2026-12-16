import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-md bg-primary/[0.07] after:absolute after:inset-0 after:-translate-x-full after:animate-[an-shimmer_1.5s_infinite] after:bg-gradient-to-r after:from-transparent after:via-white/60 after:to-transparent after:content-[''] dark:after:via-white/10", className)}
      {...props}
    />
  )
}

export { Skeleton }
