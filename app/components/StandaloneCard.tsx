import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import TextLogo from "~/components/text-logo.svg";

/**
 * One card in the middle of an otherwise empty page, under the Skybox Lofts
 * logo: signing in, and the pages a guest's invite link can lead to.
 */
export function StandaloneCard({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen site-bg">
      <Card className="max-w-md md:shadow-xl min-w-full md:mx-auto md:min-w-[500px] min-h-[550px]">
        <CardHeader>
          <a href="/" aria-label="Go home" className="w-fit m-auto mb-8">
            <img
              src={TextLogo}
              alt="Skybox Lofts"
              className="drop-shadow-xl hover:scale-[1.05] transition-transform duration-200"
            />
          </a>
          <CardTitle className="text-2xl text-start">
            <h1>{title}</h1>
          </CardTitle>
          {description && (
            <CardDescription className="text-start">
              {description}
            </CardDescription>
          )}
        </CardHeader>
        {children && <CardContent className="mt-4">{children}</CardContent>}
      </Card>
    </main>
  );
}
