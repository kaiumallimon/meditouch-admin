"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiUserAddLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";

export default function AddAgentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [image, setImage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!image) {
      toast.error("Please upload a profile photo first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          address,
          dob,
          gender,
          image,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailSent: boolean };
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to register agent");
      }

      toast.success(
        json.data?.emailSent
          ? "Agent registered & credentials emailed!"
          : "Agent registered successfully!"
      );
      router.push("/agents");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Add an Agent"
        subtitle="Provisions a Better Auth account and creates an agent record in MongoDB."
      />

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Agents", href: "/agents" },
          { label: "Add Agent" },
        ]}
      />

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImageUploadField
            folder="agents"
            value={image}
            onChange={setImage}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Name"
              value={name}
              onChange={setName}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Phone"
              value={phone}
              onChange={setPhone}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Address / District"
              value={address}
              onChange={setAddress}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Date of Birth"
              type="date"
              value={dob}
              onChange={setDob}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Select
              label="Gender"
              selectedKey={gender}
              onSelectionChange={(k) =>
                setGender((String(k) as "Male" | "Female" | "Other") || "Male")
              }
              className="w-full"
              triggerClassName="w-full rounded-full h-10 px-4 justify-between"
            >
              <SelectItem id="Male">Male</SelectItem>
              <SelectItem id="Female">Female</SelectItem>
              <SelectItem id="Other">Other</SelectItem>
            </Select>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="medium"
            disabled={loading}
            className="w-full rounded-full h-11"
          >
            {loading ? (
              <span className="inline-flex items-center gap-2">
                <Spinner size="sm" />
                Registering Agent...
              </span>
            ) : (
              "Register Agent"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
