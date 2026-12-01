import type {Metadata} from "next";
import {GoalsView} from "@/components/workspace/goals-view";
export const metadata:Metadata={title:"Mục tiêu"};
export default function GoalsPage(){return <GoalsView/>;}
