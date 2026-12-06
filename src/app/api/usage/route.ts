import { usageRecords } from "../../../lib/usageData";

export function GET(request: Request): Response {
  const searchParams = new URL(request.url).searchParams;
  const unsupportedParameters = [...searchParams.keys()].filter(
    (parameter) => parameter !== "service",
  );

  if (unsupportedParameters.length > 0) {
    return Response.json(
      {
        error: {
          message: "Unsupported query parameter.",
          parameters: unsupportedParameters,
        },
      },
      { status: 400 },
    );
  }

  const serviceValues = searchParams.getAll("service");
  if (serviceValues.length > 1) {
    return Response.json(
      { error: { message: "Provide the service parameter only once." } },
      { status: 400 },
    );
  }

  if (serviceValues.length === 0) {
    return Response.json({ data: usageRecords, count: usageRecords.length });
  }

  const service = serviceValues[0].trim().toLowerCase();
  if (!service) {
    return Response.json(
      { error: { message: "The service parameter must not be empty." } },
      { status: 400 },
    );
  }

  const availableServices = [...new Set(usageRecords.map((record) => record.service))];
  if (!availableServices.includes(service)) {
    return Response.json(
      {
        error: {
          message: `Unknown service: ${service}`,
          availableServices,
        },
      },
      { status: 400 },
    );
  }

  const data = usageRecords.filter((record) => record.service === service);
  return Response.json({ data, count: data.length });
}
