import { useNavigate, useParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import PageHeader from "../components/layout/PageHeader.jsx";
import TripForm, { emptyTripForm, tripToForm } from "../components/trips/TripForm.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Button from "../components/ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useTrips } from "../context/TripsContext.jsx";

/** Handles both /app/trips/new (create) and /app/trips/:tripId/edit (edit). */
export default function CreateTripPage() {
  const { tripId } = useParams();
  const { preferences } = useAuth();
  const { getTrip, createTrip, updateTrip } = useTrips();
  const navigate = useNavigate();

  const isEditing = Boolean(tripId);
  const trip = isEditing ? getTrip(tripId) : null;

  if (isEditing && !trip) {
    return (
      <EmptyState
        icon={SearchX}
        title="Trip not found"
        description="It may have been deleted."
        action={<Button to="/app/trips">Back to saved trips</Button>}
      />
    );
  }

  // Errors are not caught here on purpose: TripForm shows them next to the fields.
  const handleSubmit = async (form) => {
    if (isEditing) {
      await updateTrip(trip.id, form);
      navigate(`/app/trips/${trip.id}`);
    } else {
      const created = await createTrip(form);
      navigate(`/app/trips/${created.id}`);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={isEditing ? "Edit trip" : "New trip"}
        title={isEditing ? `Edit ${trip.destination}` : "Plan a new trip"}
        description={
          isEditing
            ? "Update your trip details. Changing dates or budget will be reflected in your plan."
            : "A few details and we'll take it from there. Your saved profile preferences are pre-filled."
        }
      />
      <TripForm
        key={tripId ?? "new"}
        initialValues={isEditing ? tripToForm(trip) : emptyTripForm(preferences)}
        isEditing={isEditing}
        onSubmit={handleSubmit}
        onCancel={() => navigate(-1)}
      />
    </div>
  );
}
