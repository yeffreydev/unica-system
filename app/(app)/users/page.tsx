"use client";
import { UsersTable } from "./UsersTable";
export default function Users() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Usuarios</h1>
        <p className="mt-1 text-sm text-muted-foreground">Socios de la asociación, sus datos y su cargo.</p>
      </div>
      <UsersTable />
    </div>
  );
}
