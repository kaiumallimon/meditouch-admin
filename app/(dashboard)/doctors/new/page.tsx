"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <UserPlus className="h-6 w-6 text-primary" />
          Register Doctor
        </h1>
        <p className="text-sm text-muted-foreground">
          Provisions a Better Auth doctor account (doctor role) and stores the
          profile in MongoDB.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Doctor Details</CardTitle>
          <CardDescription>
            All fields and at least one medical degree are required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <ImageUploadField
              folder="doctors"
              value={image}
              onChange={setImage}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. John Doe"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@meditouch.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+8801..."
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>District</Label>
                <Input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Dhaka"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Gender</Label>
                <Select
                  value={gender}
                  onValueChange={(v) =>
                    setGender((v as "Male" | "Female" | "Other") || "Male")
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>BMDC / License ID</Label>
                <Input
                  value={licenseId}
                  onChange={(e) => setLicenseId(e.target.value)}
                  placeholder="A-12345"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Specialization</Label>
                <Input
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="Cardiology"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Visiting Fee (৳)</Label>
                <Input
                  type="number"
                  min={0}
                  value={visitingFee}
                  onChange={(e) => setVisitingFee(e.target.value)}
                  placeholder="800"
                  required
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <Label>Medical Degrees</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addDegree}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add Degree
                </Button>
              </div>

              {degrees.map((deg, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 sm:grid-cols-[1fr_110px_1fr_auto] items-end border p-3 rounded-md"
                >
                  <div className="space-y-1">
                    <Label className="text-xs">Institution</Label>
                    <Input
                      value={deg.institution}
                      onChange={(e) =>
                        updateDegree(idx, "institution", e.target.value)
                      }
                      placeholder="Dhaka Medical College"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Passed Year</Label>
                    <Input
                      value={deg.passedYear}
                      onChange={(e) =>
                        updateDegree(idx, "passedYear", e.target.value)
                      }
                      placeholder="2018"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Degree</Label>
                    <Input
                      value={deg.degree}
                      onChange={(e) =>
                        updateDegree(idx, "degree", e.target.value)
                      }
                      placeholder="MBBS"
                      required
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={degrees.length <= 1}
                    onClick={() => removeDegree(idx)}
                    className="text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Registering Doctor...
                </>
              ) : (
                "Register Doctor"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
