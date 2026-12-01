import type {Metadata} from "next";
import {PredictiveView} from "@/components/workspace/predictive-view";
export const metadata:Metadata={title:"Dự báo"};
export default function Page(){return <PredictiveView />;}
