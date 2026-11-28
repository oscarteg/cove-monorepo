import { Button } from "@repo/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/dialog";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { Pipeline } from "@repo/ui/components/rams-content";
import { SectionHeader, StatusBadge } from "@repo/ui/components/rams-core";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Textarea } from "@repo/ui/components/textarea";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/_auth/app/components")({
  component: ComponentCatalog,
});

function ComponentCatalog() {
  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [view, setView] = useState<"empty" | "loading" | "error">("empty");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Components</h1>
        <p className="text-muted-foreground">
          The starter's working UI kit. Use the theme menu to inspect light and dark.
        </p>
      </div>
      <section aria-label="Design tokens">
        <SectionHeader label="Design tokens" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Paper", "bg-background text-foreground"],
            ["Ink", "bg-foreground text-background"],
            ["Accent", "bg-primary text-primary-foreground"],
            ["Muted", "bg-muted text-muted-foreground"],
          ].map(([label, classes]) => (
            <div key={label} className={`border p-6 ${classes}`}>
              {label}
            </div>
          ))}
        </div>
        <p className="mt-4 text-xl font-semibold">Archivo for readable interface text</p>
        <p className="mt-2 font-mono text-sm">Space Mono for labels and metadata</p>
      </section>
      <section aria-label="Form example">
        <SectionHeader label="Forms and dialogs" />
        <form
          className="grid max-w-lg gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setSavedName(name.trim());
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="example-name">Project name</Label>
            <Input
              id="example-name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="example-description">Description</Label>
            <Textarea id="example-description" placeholder="What are you building?" />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit">Save example</Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setName("");
                setSavedName("");
              }}
            >
              Reset
            </Button>
            <Dialog>
              <DialogTrigger render={<Button type="button" variant="outline" />}>
                Open dialog
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>A focused decision</DialogTitle>
                  <DialogDescription>
                    Dialogs keep the action small and preserve the page underneath.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose render={<Button />}>Close example</DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button disabled>Disabled</Button>
          </div>
          <p role="status" className="min-h-6 text-sm">
            {savedName && `Saved "${savedName}" in this example.`}
          </p>
        </form>
      </section>
      <section aria-label="Data states">
        <SectionHeader label="Data states" />
        <div className="mb-4 flex flex-wrap gap-3">
          {(["empty", "loading", "error"] as const).map((state) => (
            <Button
              key={state}
              variant={view === state ? "secondary" : "outline"}
              aria-pressed={view === state}
              onClick={() => setView(state)}
            >
              {state[0].toUpperCase() + state.slice(1)}
            </Button>
          ))}
        </div>
        <div className="min-h-36 border p-6">
          {view === "empty" && (
            <>
              <h2 className="text-xl font-semibold">No projects yet</h2>
              <p className="mt-2 text-muted-foreground">Create a project to start collaborating.</p>
            </>
          )}
          {view === "loading" && (
            <div role="status" className="space-y-3">
              <span className="sr-only">Loading example</span>
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-full max-w-sm" />
            </div>
          )}
          {view === "error" && (
            <div role="alert" className="space-y-3">
              <p>Projects could not be loaded.</p>
              <Button variant="outline" onClick={() => setView("empty")}>
                Retry example
              </Button>
            </div>
          )}
        </div>
      </section>
      <section aria-label="Rams compositions">
        <SectionHeader label="Rams compositions" />
        <div className="space-y-6">
          <StatusBadge label="Ready for review" />
          <Pipeline steps={["Configure", "Build", "Verify"]} activeIndex={1} />
        </div>
      </section>
    </div>
  );
}
