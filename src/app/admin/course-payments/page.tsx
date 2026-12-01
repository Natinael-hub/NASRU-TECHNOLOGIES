import { CoursePaymentManager } from "@/components/admin/course-payment-manager";
export const dynamic="force-dynamic";
export default function CoursePaymentsPage(){return <CoursePaymentManager editable={process.env.VERCEL_ENV==="production"}/>;}
