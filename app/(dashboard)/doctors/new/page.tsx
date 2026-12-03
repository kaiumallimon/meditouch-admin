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

interface DegreeForm {
  institution: string;
  passedYear: string;
  degree: string;
}

export default function RegisterDoctorPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [licenseId, setLicenseId] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [visitingFee, setVisitingFee] = useState("");
  const [image, setImage] = useState("");
  const [degrees, setDegrees] = useState<DegreeForm[]>([
    { institution: "", passedYear: "", degree: "" },
  ]);

  function addDegree() {
    setDegrees((prev) => [
      ...prev,
      { institution: "", passedYear: "", degree: "" },
    ]);
  }

  function removeDegree(index: number) {
    if (degrees.length <= 1) return;
    setDegrees((prev) => prev.filter((_, i) => i !== index));
  }

  function updateDegree(
    index: number,
    field: keyof DegreeForm,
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
      const res = await fetch("/api/v1/admin/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          district,
          dob,
          gender,
          licenseId,
          specialization,
          visitingFee: Number(visitingFee),
          image,
          degrees,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailSent: boolean; emailNote?: string };
        error?: { message: string };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to register doctor");
      }

      toast.success(
        json.data?.emailSent
          ? "Doctor registered & credentials emailed!"
          : "Doctor registered successfully!"
      );
      router.push("/doctors");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-title-1-semibold text-text-primary flex items-center gap-2">
          <RiUserAddLine className="size-6 text-accent-500" />
          Register Doctor
        </h1>
        <p className="text-body-regular text-text-secondary">
          Provisions a Better Auth doctor account (doctor role) and stores the
          profile in MongoDB.
        </p>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <ImageUploadField
            folder="doctors"
            value={image}
            onChange={setImage}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={name}
              onChange={setName}
              placeholder="Dr. John Doe"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="doctor@meditouch.com"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Phone"
              value={phone}
              onChange={setPhone}
              placeholder="+8801..."
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="District"
              value={district}
              onChange={setDistrict}
              placeholder="Dhaka"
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
            <Input
              label="BMDC / License ID"
              value={licenseId}
              onChange={setLicenseId}
              placeholder="A-12345"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Specialization"
              value={specialization}
              onChange={setSpecialization}
              placeholder="Cardiology"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Visiting Fee (৳)"
              type="number"
              value={visitingFee}
              onChange={setVisitingFee}
              placeholder="800"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <Label>Medical Degrees</Label>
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
                  placeholder="Dhaka Medical College"
                  isRequired
                  fieldClassName="rounded-full h-9 px-3.5"
                />
                <Input
                  label="Passed Year"
                  value={deg.passedYear}
                  onChange={(v) => updateDegree(idx, "passedYear", v)}
                  placeholder="2018"
                  isRequired
                  fieldClassName="rounded-full h-9 px-3.5"
                />
                <Input
                  label="Degree"
                  value={deg.degree}
                  onChange={(v) => updateDegree(idx, "degree", v)}
                  placeholder="MBBS"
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
                Registering Doctor...
              </span>
            ) : (
              "Register Doctor"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
