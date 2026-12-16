import { FileText } from "lucide-react";

export default function RequestsPage() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array(4)
        .fill("")
        .map((_, index) => (
          <div
            key={index}
            className="flex items-start space-x-4 rounded-2xl border border-border/70 bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
          >
            <div className="flex-shrink-0">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-sm font-medium leading-none">
                Documento de Prestamo
              </p>
              <p className="text-sm text-muted-foreground">
                Es un documento para solicitar el ingreso a la asociación.
              </p>
            </div>
          </div>
        ))}
    </div>
  );
}
