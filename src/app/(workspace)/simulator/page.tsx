import type {Metadata} from "next";
import {PredictiveView} from "@/components/workspace/predictive-view";
export const metadata:Metadata={title:"Mô phỏng"};
export default function Page(){return <PredictiveView purchase/>;}
