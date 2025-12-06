import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Loader2, Plus, FolderOpen } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type Project = {
  id: string;
  name: string;
  roomType: string | null;
  style: string | null;
  budget: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export default function Projects() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  const { data, isLoading } = useQuery<{ success: boolean; projects: Project[] }>({
    queryKey: ["/api/projects"],
    enabled: isAuthenticated,
  });

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loader-auth" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-4">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2" data-testid="text-login-required">Login Required</h1>
          <p className="text-muted-foreground mb-6" data-testid="text-login-description">
            Please log in to view and manage your renovation projects.
          </p>
          <Button
            onClick={() => window.location.href = "/api/login"}
            data-testid="button-login"
          >
            Login with Replit
          </Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loader-projects" />
      </div>
    );
  }

  const projects = data?.projects || [];

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2" data-testid="text-page-title">Your Renovation Projects</h1>
          <p className="text-muted-foreground" data-testid="text-page-description">
            Manage and resume your renovation planning sessions
          </p>
        </div>
        <Button
          onClick={() => setLocation("/")}
          data-testid="button-new-project"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card className="text-center py-12" data-testid="card-empty-state">
          <CardContent className="pt-6">
            <FolderOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2" data-testid="text-no-projects">No Projects Yet</h3>
            <p className="text-muted-foreground mb-6" data-testid="text-create-first">
              Start your first renovation project by creating a new one
            </p>
            <Button
              onClick={() => setLocation("/")}
              data-testid="button-create-first"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project) => (
            <Card
              key={project.id}
              className="hover-elevate active-elevate-2 cursor-pointer transition-all"
              onClick={() => setLocation(`/chat?projectId=${project.id}`)}
              data-testid={`card-project-${project.id}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="line-clamp-1" data-testid={`text-project-name-${project.id}`}>
                    {project.name || "Untitled Project"}
                  </CardTitle>
                </div>
                <CardDescription data-testid={`text-project-date-${project.id}`}>
                  {project.updatedAt
                    ? `Updated ${new Date(project.updatedAt).toLocaleDateString()}`
                    : "New project"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {project.roomType && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Room:</span>
                      <Badge variant="secondary" data-testid={`badge-room-${project.id}`}>
                        {project.roomType}
                      </Badge>
                    </div>
                  )}
                  {project.style && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Style:</span>
                      <Badge variant="secondary" data-testid={`badge-style-${project.id}`}>
                        {project.style}
                      </Badge>
                    </div>
                  )}
                  {project.budget && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Budget:</span>
                      <Badge variant="secondary" data-testid={`badge-budget-${project.id}`}>
                        ${project.budget.toLocaleString()}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
