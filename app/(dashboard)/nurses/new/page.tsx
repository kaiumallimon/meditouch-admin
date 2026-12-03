"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <UserPlus className="h-6 w-6 text-primary" />
          Add a Nurse
        </h1>
        <p className="text-sm text-muted-foreground">
          Register a certified nurse for home care services.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nurse Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <ImageUploadField
              folder="nurses"
              value={image}
              onChange={setImage}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>District</Label>
                <Input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Service Charge (৳)</Label>
                <Input
                  type="number"
                  min={0}
                  value={charge}
                  onChange={(e) => setCharge(e.target.value)}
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
                    setGender((v as "Male" | "Female" | "Other") || "Female")
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <Label>Nursing Qualifications</Label>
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
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Year</Label>
                    <Input
                      value={deg.year}
                      onChange={(e) =>
                        updateDegree(idx, "year", e.target.value)
                      }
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
                  Registering Nurse...
                </>
              ) : (
                "Register Nurse"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
