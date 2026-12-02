import {ResourceManager} from "@/components/admin/resource-manager";
export const dynamic="force-dynamic";
export default function ManageResourcesPage(){return <ResourceManager editable={process.env.VERCEL_ENV==="production"}/>;}
