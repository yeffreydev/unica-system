import { CheckCircle, Eye, FileText } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const requestsData = [
  {
    id: 1,
    title: "Solicitud de Ingresos",
    description: "Es un documento para solicitar el ingreso a la asociación.",
    link: "/requests/income-application-form",
    viewLink: "/requests/view/income-applications",
  },
  {
    id: 2,
    title: "Solicitud de Prestamo",
    description: "Es un documento para solicitar un prestamo a la asociación.",
    link: "/requests/loan-application-form",
    viewLink: "/requests/view/loan-applications",
  },
];

export default function RequestsPage() {
  return (
    <div className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight">
          Formularios disponibles
        </h1>
        <div className="grid gap-5 md:grid-cols-2">
          {requestsData.map((item) => (
            <Card
              key={item.id}
              className="group transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
            >
              <CardHeader className="flex flex-row items-center space-x-4 p-6">
                <CheckCircle className="h-8 w-8 flex-shrink-0 text-primary" />
                <CardTitle className="text-lg font-semibold text-foreground">
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </CardContent>
              <CardFooter className="flex flex-col space-y-3 p-6 pt-0 sm:flex-row sm:space-y-0 sm:space-x-4 sm:justify-between">
                <Button
                  asChild
                  cy-data="open-form"
                  className="w-full sm:w-auto"
                >
                  <Link
                    href={item.link}
                    className="flex items-center justify-center"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Llenar Formulario
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  <Link
                    href={item.viewLink}
                    className="flex items-center justify-center"
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Ver Solicitudes
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
    </div>
  );
}
