import Swal from "sweetalert2";

const BRAND = "#0f5d4a";

export const swalSuccess = (title: string) =>
  Swal.fire({
    title,
    icon: "success",
    draggable: true,
    confirmButtonColor: BRAND,
    confirmButtonText: "OK",
  });

export const swalError = (title: string) =>
  Swal.fire({
    title,
    icon: "error",
    draggable: true,
    confirmButtonColor: BRAND,
    confirmButtonText: "OK",
  });

export const swalInfo = (title: string) =>
  Swal.fire({
    title,
    icon: "info",
    draggable: true,
    confirmButtonColor: BRAND,
    confirmButtonText: "OK",
  });

export default Swal;
