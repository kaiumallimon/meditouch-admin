"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiAddLine, RiDeleteBinLine, RiUserAddLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { Select, SelectItem } from "@/components/base/select/select";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";

interface NurseDegreeForm {
  degree: string;
  year: string;
  institution: string;
}

export default function AddNursePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [charge, setCharge] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Female");
  const [image, setImage] = useState("");
  const [degrees, setDegrees] = useState<NurseDegreeForm[]>([
    { degree: "", year: "", institution: "" },
  ]);

  function addDegree() {
    setDegrees((prev) => [...prev, { degree: "", year: "", institution: "" }]);
  }

  function removeDegree(index: number) {
    if (degrees.length <= 1) return;
    setDegrees((prev) => prev.filter((_, i) => i !== index));
  }

  function updateDegree(
    index: number,
    field: keyof NurseDegreeForm,
    value: string
  ) {
    setDegrees((prev) =>
      prev.map((d, i) => (i === index ? { ...d, [field]: value } : d))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!image) {
      toast.error("Please upload a profile photo first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/nurses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          district,
          charge: Number(charge),
          dob,
          gender,
          image,
          degrees,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to add nurse");
      }

      toast.success("Nurse added successfully");
      router.push("/nurses");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add nurse");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Add a Nurse"
        subtitle="Register a certified nurse for home care services."
      />

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Nurses", href: "/nurses" },
          { label: "Add Nurse" },
        ]}
      />

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImageUploadField
            folder="nurses"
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
              label="District"
              value={district}
              onChange={setDistrict}
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Service Charge (৳)"
              type="number"
              value={charge}
              onChange={setCharge}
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
                setGender(
                  (String(k) as "Male" | "Female" | "Other") || "Female"
                )
              }
              className="w-full"
              triggerClassName="w-full rounded-full h-10 px-4 justify-between"
            >
              <SelectItem id="Female">Female</SelectItem>
              <SelectItem id="Male">Male</SelectItem>
              <SelectItem id="Other">Other</SelectItem>
            </Select>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <Label>Nursing Qualifications</Label>
              <Button
                type="button"
                variant="secondary"
                size="small"
                leadingIcon={RiAddLine}
                className="rounded-full px-3"
                onClick={addDegree}
              >
                Add Degree
              </Button>
            </div>

            {degrees.map((deg, idx) => (
              <div
                key={idx}
                className="grid gap-3 sm:grid-cols-[1fr_120px_1fr_auto] items-end rounded-2xl border border-separator-border p-3"
              >
                <Input
                  label="Institution"
                  value={deg.institution}
                  onChange={(v) => updateDegree(idx, "institution", v)}
                  isRequired
                  fieldClassName="rounded-full h-9 px-3.5"
                />
                <Input
                  label="Year"
                  value={deg.year}
                  onChange={(v) => updateDegree(idx, "year", v)}
                  isRequired
                  fieldClassName="rounded-full h-9 px-3.5"
                />
                <Input
                  label="Degree"
                  value={deg.degree}
                  onChange={(v) => updateDegree(idx, "degree", v)}
                  isRequired
                  fieldClassName="rounded-full h-9 px-3.5"
                />
                <IconButton
                  type="button"
                  icon={RiDeleteBinLine}
                  size="small"
                  aria-label="Remove degree"
                  disabled={degrees.length <= 1}
                  onClick={() => removeDegree(idx)}
                />
              </div>
            ))}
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
                Registering Nurse...
              </span>
            ) : (
              "Register Nurse"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
